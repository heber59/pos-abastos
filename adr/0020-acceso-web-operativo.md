# 0020 · Ingreso operativo desde la web

- Fecha: 2026-11-30.
- Rol: desarrollo web y UX/UI.
- Rama: `feat/hu-03-web-acceso-operativo`.
- Historia: [HU-03](HU-03-seguimiento.md).
- Estado: evaluación aprobada, pendiente de revisión humana.

La web ofrece ingreso con negocio, usuario y contraseña en `/acceso`.
Los cambios de sesión se procesan en Next.js mediante Server Actions. El
servidor web conecta con la [API privada](0019-acceso-api-operativa.md) en
el destino confiable `POS_OPERATIONAL_API_URL`. Cada lectura o mutación
autenticada pasa por la API. El alta verifica el rol vigente y se limita
a un vendedor en el negocio del administrador. La interfaz de vendedor
muestra el estado de su sesión y la salida.

El token se aloja en una cookie HttpOnly, SameSite=Lax, con vencimiento
tomado de la API y alcance del host. Las conexiones fuera del loopback
local explícito usan una cookie Secure. Cerrar sesión revoca en PostgreSQL
y elimina la cookie. Si la API no confirma revocación ni devuelve sesión
inválida, se presenta un error y se conserva la cookie para reintentar.
La API privada recibe el token por cabecera. Las respuestas de las acciones
solo devuelven estados y mensajes de interfaz.

Cuando se configura el acceso operativo, la ruta y las acciones del catálogo
de demostración se deshabilitan aunque ambas variables estén presentes.
Con solo la URL de demostración, el catálogo local sigue disponible.

La interfaz reutiliza tarjetas, tipografía, foco y modo claro u oscuro
del [acuerdo de UX/UI](0003-fundamentos-ux-ui.md). Los errores de envío se
anuncian con texto, icono y color. La confirmación de alta y los avisos de
sesión usan estados informativos. El tema de negocio y las pantallas
operativas quedan para sus respectivos incrementos.

Se preserva la validación de origen predeterminada de Next.js para Server
Actions. Se conservan las dependencias y la configuración de Compose.
[Cookies](https://nextjs.org/docs/app/api-reference/functions/cookies) y
[validación de origen](https://nextjs.org/docs/app/guides/data-security#allowed-origins-advanced).

Desarrollo leyó AGENTS.md, flow.md y la skill de desarrollo. Instrucciones
del entorno nativo en [la guía web](../apps/web/README.md#acceso-operativo-en-local).

## Verificación

Pasaron `bun install --frozen-lockfile` y la compilación de ambos servicios
en una copia temporal. La compilación web sin variables operativas dejó
`/acceso` dinámica y el arranque leyó las variables del entorno.

En Chrome con PostgreSQL 19.0 y NestJS locales, se aprovisionó un
administrador ficticio mediante la CLI. Se verificaron el error genérico
de credenciales, ingreso, recarga con sesión, alta de vendedor, salida y
revocación, ingreso de vendedor sin formulario de alta y rechazo HTTP 403
del alta con su sesión. Se comprobaron el foco por teclado y la ausencia
de desplazamiento horizontal a 320 px en oscuro, además del recorrido
de vendedor a 1280 px en claro. La cookie local presentó HttpOnly,
SameSite=Lax y vencimiento. Las respuestas de acciones no contenían los
secretos de prueba y la sesión no se guardó en localStorage. Los procesos
temporales se cerraron al terminar.

El contraste calculado de los tokens del tema Neutro fue de al menos
15:1 para texto principal y botón, 8,56:1 en el error y 15,63:1 en el
foco sobre la superficie.

## Evaluación independiente

La evaluación técnica repitió las compilaciones e instalaciones congeladas,
38 pruebas unitarias y 14 integraciones con PostgreSQL 19.0. Al configurar
ambos modos, `/acceso` respondió 200 y `/catalogo` devolvió 404. El
helper de demostración rechazó la operación antes de consultar la API.

UX/UI repitió en Chrome el recorrido de administrador y vendedor con una
base de datos temporal. Verificó el aviso genérico de credenciales, el
alta y su confirmación, la cookie local HttpOnly con SameSite=Lax, la
revocación al salir y la ausencia del alta para el vendedor. A 320 px en
oscuro no hubo desbordamiento y el foco visible fue de 2 px. El vendedor
ingresó en claro a 1280 px. Se detuvieron solo los procesos de prueba.

En un proxy HTTPS local con certificado efímero, Chrome conservó la sesión
al recargar y eliminó la cookie al salir. Se comprobaron los atributos
`Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` y el vencimiento de
`__Host-pos-session`. PostgreSQL confirmó la revocación.
