# 0031 · Panel web de plataforma e invitaciones

- Fecha: 2026-12-02.
- Rol: desarrollo web y UX/UI.
- Rama: `feat/plataforma-panel-web`.
- Estado: en revisión.

El [acceso del negocio](../apps/web/src/app/acceso/page.jsx) enlaza a
`/plataforma/login`. El panel usa una sesión de operador distinta de la
sesión de personal. Su cookie HttpOnly tiene SameSite=Lax, vencimiento
informado por la API y Secure, salvo el loopback explícito del
[acceso web](0020-acceso-web-operativo.md). La validación de sesión y las
operaciones del panel se realizan en servidor mediante la
[API privada](0030-api-plataforma.md).

El operador consulta negocios y estado de invitación, crea el negocio
y envía la primera invitación, reenvía o revoca con confirmación. La
vigencia del formulario es de siete días por defecto y puede ajustarse
entre uno y treinta. El panel presenta el error de entrega cuando la API
carece de proveedor. Si falla la entrega tras registrar un negocio, se
consulta su estado antes de reenviar. El listado incluye cursores y la
auditoría de accesos permite filtrar por identificador de negocio. Las
filas omiten correos, cuentas de personal y credenciales.

`/invitacion` recupera el token del fragmento, lo retira inmediatamente
de la URL y lo mantiene en memoria mientras se completa el formulario
de credenciales. Se envía en el cuerpo de la acción y se descarta al
aceptar. El flujo termina en `/acceso`. La página declara
`Referrer-Policy: no-referrer` y las respuestas de acciones contienen
solo estados y mensajes de interfaz.

Desarrollo leyó AGENTS.md, flow.md, el [ADR de UX/UI](0003-fundamentos-ux-ui.md)
y la guía local de Server Actions de Next.js. La integración del correo
real y la unificación del historial de auditoría quedan para sus
incrementos. Sigue evaluación independiente.

## Verificación

Pasaron la instalación con archivo de bloqueo y la compilación de API y
web en una copia temporal. En Chrome, con NestJS y PostgreSQL aislados,
se verificaron la cookie separada, el ingreso y la salida del operador,
alta, reenvío, revocación, rechazo de la primera invitación y aceptación
de la nueva en la misma pestaña. El fragmento desapareció de la URL y el
token quedó fuera del formulario visible y del almacenamiento local.
El nuevo administrador entró en el negocio y su sesión no abrió el panel.

Se comprobó el filtro por negocio y la siguiente página de auditoría,
el foco por teclado y el diseño sin desplazamiento horizontal a 360 y
768 px. Una API local sin adaptador mostró el aviso 503 y conservó la
base sin el negocio solicitado. La captura de invitaciones se realizó
en memoria en el arnés temporal. Se cerró el clúster al terminar.

## Evaluación independiente

La instalación congelada y la compilación de producción pasaron. La API
conservó el conjunto ya verificado de 38 unitarias y 17 integraciones.
En Chrome se repitieron el alta de negocio, la captura de una invitación
de prueba, la aceptación y el acceso del nuevo administrador. Su sesión
de negocio quedó fuera del panel. Se verificaron el filtro por negocio,
el foco de teclado y la vista a 360 y 768 px en claro y oscuro.
