# HU-03 · Seguimiento de clientes y configuración del negocio

## Ficha y persistencia de clientes

- **Fecha:** 2026-11-27.
- **Rol:** desarrollo de API.
- **Estado del incremento:** en revisión.
- **Rama:** `feat/hu-03-ficha-clientes`.
- **Historias relacionadas:** HU-03 y futura asociación de un cliente en HU-04.

La ficha requiere nombre y cédula. Correo y contacto son opcionales y se
guardan cuando se proporcionan. La cédula se conserva como texto,
incluidos los ceros iniciales y los caracteres internos. Solo se limpian
los espacios exteriores. La ficha admite únicamente esos cuatro campos
además del identificador interno del cliente.

La [migración 002](../apps/api/src/database/migrations/002-customers.sql)
crea la tabla de clientes. El [repositorio](../apps/api/src/modules/customers/postgres-customer-repository.ts)
crea y recupera fichas por identificador y permite búsqueda exacta por
cédula dentro de un negocio. Las consultas son parametrizadas. La búsqueda
devuelve las coincidencias del negocio para que el caso de uso pueda
tratarlas explícitamente si aparecen varias; queda pendiente acordar la
regla de deduplicación antes de adoptarla en una operación de registro.
Se reutiliza el conector PostgreSQL del
[ADR 0006](0006-persistencia-catalogo.md).

Se ejecutaron `bun install --frozen-lockfile`, `bun run test` (9 pruebas
aprobadas) y `bun run test:postgres` (2 integraciones aprobadas contra
PostgreSQL 19.0) según la [guía de la API](../apps/api/README.md#pruebas).
Con datos ficticios se comprobó la ficha con y sin datos opcionales, la
cédula textual, la validación de campos, la búsqueda exacta y la
separación entre negocios.

Desarrollo leyó AGENTS.md, flow.md y las skills de desarrollo y dependencias.
Evaluación independiente recibe la entrega. La API deberá derivar el
ámbito de la sesión verificada antes de exponer rutas. La autenticación,
la asociación con ventas y el resto de configuración de negocio siguen
pendientes en sus respectivos incrementos.

## Evaluación independiente

El 2026-11-27, evaluación aplicó AGENTS.md, flow.md y la skill de revisión.
En una copia limpia de `0425799`, la instalación congelada conservó el hash
de `bun.lock`. Pasaron las nueve pruebas unitarias y las dos integraciones
contra PostgreSQL 19.0 local, incluidas las regresiones del catálogo. El
clúster de prueba se detuvo al terminar.

Se confirmó que la ficha requiere nombre y cédula textual, conserva ceros
iniciales y admite correo y contacto opcionales. Las consultas parametrizan
el ámbito del negocio y devuelven todas las coincidencias exactas de cédula
para que el caso de uso pueda decidir cómo tratarlas. La regla de duplicados
queda pendiente según el alcance registrado.

El diff contra `1b6ce02` pasó `git diff --check` y sumó 294 líneas antes de
agregar esta evidencia. Se aprueba el incremento para revisión humana.
Coordinación recibe la entrega y HU-03 sigue abierta.

## 2026-11-27 · Seguimiento y traspaso de HU-03

- **Rol:** responsable de HU.
- **Evidencia:** evaluación independiente en `e245d71`.
- **Estado:** [en desarrollo](../HU/README.md#hu-03--registrar-clientes-y-configurar-el-negocio).

La ficha de clientes y su persistencia quedan aprobadas técnicamente
para revisión humana. Coordinación recibe este incremento. El registro
operativo requiere credenciales y sesión verificadas que determinen el
negocio y los permisos, además de una regla acordada para tratar cédulas
duplicadas. Desarrollo recibe como siguiente alcance la configuración
de medios de pago y cuentas de destino. Los criterios de HU-03 siguen abiertos
hasta completar la verificación y registrar la integración.

## 2026-11-27 · Configuración de medios de pago

- **Rol:** desarrollo de API.
- **Estado del incremento:** en revisión.
- **Rama:** `feat/hu-03-configuracion-pagos`.
- **Base:** rama de la ficha de clientes ([PR #11](https://github.com/heber59/pos-abastos/pull/11)).

La [configuración de pagos](../apps/api/src/modules/payments/payment-settings.ts)
modela medios y destinos identificados de forma estable. Cada destino
pertenece a un medio. Los medios pueden solicitar referencia, soporte o
ambos. La oferta de comprobante de venta se configura por negocio.

Inactivar un destino conserva su identificador y datos para resolver las
referencias históricas. La selección para un pago nuevo exige que el
destino esté activo y corresponda al medio elegido. El dominio contempla
casos como efectivo en caja o transferencia a un destino con nombre, sin
pedir información bancaria.

Se ejecutaron la instalación congelada y `bun run test` con Bun 1.4.5 y
Node.js 26.13.1. Pasaron 12 pruebas unitarias, incluidas las verificaciones
de configuración, inactivación y selección inválida.

Desarrollo leyó AGENTS.md, flow.md y la skill de desarrollo. Evaluación
independiente recibe la entrega. La persistencia, los permisos al exponer
la configuración, el registro de pagos y la consulta del historial quedan
para sus propios incrementos.

### Evaluación independiente

El 2026-11-27 se evaluó `9c0b979` conforme a AGENTS.md, flow.md y la
skill de revisión. En una copia limpia, con Node.js 26.13.1 y Bun 1.4.5,
la instalación congelada conservó el hash de `bun.lock`. Compilaron los
cambios y pasaron las 12 pruebas unitarias.

Se confirmó la configuración de medios y destinos genéricos, las opciones
independientes de referencia y soporte, y la oferta de comprobante. El
destino inactivo sigue disponible por identificador para consultar
referencias históricas. Los pagos nuevos requieren un destino activo del
medio elegido. El diff de implementación sumó 200 líneas contra
`d9dbf97` y pasó `git diff --check`. Se aprueba este incremento de
dominio para revisión humana. HU-03 sigue abierta.

## 2026-11-27 · Persistencia de la configuración de pagos

- **Rol:** desarrollo de API.
- **Estado del incremento:** en revisión.
- **Rama:** `feat/hu-03-persiste-configuracion-pagos`.

La [migración 005](../apps/api/src/database/migrations/005-payment-settings.sql)
guarda medios, destinos y preferencia de comprobante como un agregado por
negocio. El [repositorio](../apps/api/src/modules/payments/postgres-payment-settings-repository.ts)
recibe un ejecutor de consultas que puede pertenecer a una transacción de
la aplicación. La configuración se restaura con las reglas del dominio.

El reemplazo actualiza el agregado y su revisión en una sentencia.
Devuelve `null` si el negocio carece de configuración, la revisión se
volvió obsoleta o algún destino anterior ya no aparece con el mismo medio.
Se permite inactivar un destino, conservar su referencia histórica y añadir
destinos. Conectar el registro de pagos y la sesión de usuario corresponde a
entregas posteriores.

Con Bun 1.4.5 y Node.js 26.13.1 se verificaron la instalación congelada y
la compilación. Pasaron 21 pruebas unitarias y 4 integraciones con PostgreSQL
19.0 en un clúster temporal local. Se comprobó el aislamiento, la prevención de
borrado y reasignación, la inactivación, dos ediciones concurrentes y la
reversión desde una transacción externa. El clúster se detuvo al terminar.
Los comandos están en la [guía de la API](../apps/api/README.md#pruebas).

Desarrollo leyó AGENTS.md, flow.md y la skill de desarrollo. Evaluación
independiente recibe la entrega.

### Evaluación independiente de persistencia de pagos

El 2026-11-27, evaluación aplicó AGENTS.md, flow.md y la skill de revisión.
Desde una copia limpia de `3b41b39`, la instalación congelada conservó
`bun.lock`. Pasaron la compilación, las 21 pruebas unitarias y las cuatro
integraciones en un clúster PostgreSQL 19.0 recién creado en el puerto
local 55436. El clúster se detuvo al finalizar.

Se comprobó el aislamiento por negocio, el control de revisiones y la
reversión de una escritura dentro de una transacción externa. La
inactivación conserva el destino y su medio. El repositorio rechaza
reemplazos que retiren un destino registrado o lo asignen a otro medio.
El diff de implementación suma 260 líneas contra `3ea6396` y pasó
`git diff --check` sin cambios a la capa HTTP. Evaluación aprueba este
incremento para revisión humana. HU-03 sigue abierta.

## 2026-11-27 · Marca y paleta por negocio

- **Rol:** desarrollo de API.
- **Estado del incremento:** en revisión.
- **Rama:** `feat/hu-03-marca-y-tema-negocio`.

El servicio interno guarda nombre, referencia opcional del logo y paleta
por negocio según el [ADR de UX/UI](0003-fundamentos-ux-ui.md). La paleta
predeterminada es Neutro. El modo claro u oscuro sigue siendo una elección
del dispositivo. La referencia del logo se guarda como texto opaco.

La [migración 007](../apps/api/src/database/migrations/007-business-branding.sql)
permite crear y reemplazar la configuración del negocio. Cada reemplazo
se escribe de forma atómica cuando coincide la revisión. El servicio obtiene
el ámbito del principal resuelto mediante la membresía. El personal con
membresía activa puede leer y solo el administrador puede crear o modificar
la configuración. La administración de membresías y la sesión quedan a cargo
de sus propios incrementos.

Se ejecutaron `bun install --frozen-lockfile`, `bun run test` (26 pruebas
aprobadas) y `bun run test:postgres` (7 integraciones aprobadas) en un
clúster PostgreSQL 19.0 temporal que se detuvo al terminar. Con datos ficticios
se comprobó la paleta predeterminada, el acceso por rol y negocio y la
respuesta ante ediciones concurrentes. Los comandos están en la
[guía de la API](../apps/api/README.md#pruebas).

Desarrollo leyó AGENTS.md, flow.md y la skill de desarrollo. Evaluación
independiente recibe la rama y la evidencia.

### Evaluación independiente de marca y paleta

El 2026-11-27 se evaluó `f1054e2` conforme a AGENTS.md, flow.md y la
skill de revisión. Desde una copia limpia, la instalación congelada
conservó el hash de `bun.lock`. Pasaron la compilación, 26 pruebas
unitarias y siete integraciones en PostgreSQL 19.0 local aislado.

Se verificaron el aislamiento por negocio, la lectura para miembros activos,
la escritura administrativa, Neutro por defecto y las cuatro paletas. El
modo claro u oscuro queda en el dispositivo y la API conserva el logo como
referencia opaca. Se comprobaron ediciones concurrentes y, en una prueba
adicional en el mismo clúster temporal, que un rollback conserva nombre,
paleta y revisión anteriores. Se detuvo el clúster tras las pruebas.

El diff de implementación pasó `git diff --check` y sumó 312 líneas
contra `cfee6b4`. Evaluación aprueba el incremento para revisión humana.

Las sesiones internas de personal se documentan en
[ADR 0016](0016-sesiones-personal.md).

Las credenciales y el aprovisionamiento inicial se documentan en
[ADR 0018](0018-credenciales-personal.md).

El ingreso web y el alta de vendedores se documentan en el
[ADR 0020](0020-acceso-web-operativo.md).

## 2026-12-09 · Registro y listado de clientes

- **Rol:** desarrollo. **Rama:** `codex/ajustes-operativos-pos`.
- **Criterio:** crear fichas y consultar clientes desde el menú operativo con
  una sesión de administrador o vendedor. Las fichas registradas desde el menú
  incluyen cédula, con correo y contacto opcionales. En Caja, el alta reutiliza
  la cédula que el vendedor ya digitó en la búsqueda.
- **Evidencia:** compiló la API y pasó `node --test test/customers-postgres.integration.cjs`
  con PostgreSQL descartable. La integración verifica la ficha, la búsqueda
  exacta por cédula, dos páginas de resultados y el aislamiento entre negocios.
- **Traspaso:** coordinación recibe la implementación para revisión en navegador
  con ambos roles, validación UX/UI e integración del PR. Desarrollo leyó
  AGENTS.md, flow.md y la skill pos-desarrollo.

## 2026-12-09 · Validación de vendedores y gestión de clientes

Rama `codex/gestion-clientes-y-cobros`. Desarrollo y revisión independiente
leyeron AGENTS.md, flow.md y las skills del rol. El alta de vendedores exige
seis caracteres como mínimo, con mayúscula, número y carácter especial.
Clientes tiene margen respecto al menú. Las fichas nuevas y las ediciones
requieren cédula numérica y correo válido. El administrador puede editar o
retirar fichas. Al retirarlas se borran correo y contacto y se conserva el
vínculo para los recibos históricos. Las fichas retiradas no entran en la
búsqueda ni en ventas nuevas.

Las pruebas de PostgreSQL comprobaron permisos, aislamiento, validación,
archivo y recibos históricos. En navegador se comprobó el mensaje de
contraseña en español, el margen, el rechazo de cédula con letras y guardar
un cambio en la ficha. Sigue revisión humana del PR.

## 2026-12-09 · Acciones separadas de Clientes

Rama `codex/logs-ventas-y-acciones-clientes`. Editar y Eliminar se muestran
como botones separados con indicador de cursor. Editar abre el formulario
y Eliminar abre su propia confirmación con opción de cancelar. La página
mantiene las acciones disponibles para administradores.

Desarrollo aplicó AGENTS.md, flow.md, pos-desarrollo y el ADR de UX.
La revisión independiente y `git diff --check` pasaron. En navegador se midieron
12 px entre los botones y se verificaron el cursor, la apertura de cada acción
por separado y la cancelación de la eliminación. Sigue revisión humana.

## 2026-12-09 · Retorno a la sesión y alta de vendedores

Rama `codex/cierre-sesion-y-alta-vendedores`. La dirección base consulta la
sesión y devuelve al administrador a Mi negocio, al vendedor a Caja y al
operador a Plataforma. La barra muestra «Cerrar sesión» con texto en las
rutas protegidas y conserva la revocación de la sesión en la API.

El formulario de vendedor permite mostrar u ocultar la contraseña con
ratón o teclado. Un alta exitosa limpia el usuario y la contraseña y vuelve
a ocultarla. Si el alta falla, conserva el usuario.

Desarrollo y revisión independiente aplicaron AGENTS.md, flow.md y las
skills del rol. Pasó la compilación web. En navegador se comprobó el
retorno por rol desde la dirección base, el cierre de sesión, la portada
anónima, ambas posiciones del control de contraseña, el alta con la
contraseña visible y la conservación del usuario tras un error. Sigue
revisión humana.

## 2026-12-10 · Gestionar vendedores y editar clientes

Rama `codex/operacion-camara-vendedores`. Vendedores permite listar, activar,
desactivar y configurar permisos para Ventas, Clientes y Stock. La API
aplica los permisos a sesiones existentes y revoca la sesión al desactivar
la cuenta. Si el vendedor solo tiene Ventas puede buscar por cédula para
asociar a la venta. El permiso de Clientes habilita el directorio y el alta.

El formulario de edición de clientes ocupa el lugar del registro. En
navegador se guardó una edición y el listado conservó sus dimensiones.
También se retiró Stock a un vendedor sintético. Al ingresar, el enlace
desapareció y el acceso directo a la ruta volvió a Ventas. Las integraciones
confirmaron la autorización por negocio. Sigue revisión humana.

## 2026-12-11 · Altas y eliminación de vendedores

Rama `codex/vendedores-prestamos-ci`. La página Vendedores muestra las
cuentas activas y el botón Crear vendedor despliega el formulario. Eliminar
vendedor requiere una confirmación diferenciada. La API desactiva la
membresía, conserva el historial y revoca las sesiones. La edición de
permisos desde una página desactualizada tampoco reactiva la cuenta.

La integración HTTP con PostgreSQL comprobó el listado tras eliminar,
autorización por rol y negocio, revocación y rechazo de un nuevo inicio
de sesión. Sigue revisión humana.

## 2026-12-14 · Portada Mercado y acceso del personal

Coordinación, desarrollo, metadata y evaluación UX · rama `codex/portada-acceso`, en revisión.
Se leyeron AGENTS.md, flow.md, arquitectura, estructura, pos-desarrollo y pos-revision según el rol.
El usuario escogió Mercado entre Mercado, Cielo y Startup. La portada mantiene Atkinson,
los dos modos y los contactos en texto. Se oculta la rueda vacía hasta contar con clientes autorizados.
La foto es generada y la venta es ilustrativa. La demo y la paleta del comercio se conservan.

La decisión de acceso sustituye la del ADR 0039. Sin código se exige un único negocio
activo para el usuario de personal. Ante duplicidad se mantiene el error genérico y el
formulario explica cuándo indicar el negocio. El operador entra por un enlace explícito.
Ambos ámbitos vuelven a / al revocar la sesión o si ya venció. Una falla al revocar muestra error.

- 20b2f92. Pasaron 42 pruebas de API y las integraciones catalog-http y staff-credentials
  con PostgreSQL 19. Con formularios Next y API simulada se verificaron los destinos de
  administrador, vendedor con ventas y operador, la eliminación de cookie y el retorno a /.
- c5b8e4b. Pasaron las cinco pruebas web y la compilación. Chrome a 360 y 1280 px,
  en claro y oscuro, sin desborde. Se comprobó foco por teclado y se corrigieron los
  importes truncados del recibo. UX confirmó el total de $10.500 en las cuatro combinaciones.
- Metadata verificó que producción devolvía 404 para robots y sitemap. En local ambos
  responden 200. La portada incluye URL canónica, JSON-LD e indexación. Acceso lleva noindex.

Pendientes para revisión humana e integración. Verificar el flujo completo con HTTPS y API
real tras desplegar y enviar el sitemap en Search Console. HU-03 sigue abierta.

### 2026-12-14 · Contacto por WhatsApp

HU-03, desarrollo, PR #86. El usuario confirmó el primer teléfono público como canal de WhatsApp. Habla con nosotros abre un saludo editable. Compilación Docker correcta y HTTP 200 en el puerto 3410. Se verificaron el destino y el texto decodificado sin enviar mensajes. Pendiente revisión humana.

### 2026-12-14 · Una cuenta en varios negocios

HU-03 en revisión, rama `codex/portada-acceso`, PR #86. Actualiza la decisión anterior.
El usuario pidió retirar la ayuda del campo Negocio. Acordó mantener independientes las cuentas
históricas y reservar los nombres nuevos para todo el personal. Si hay varias cuentas antiguas
activas con igual nombre, se requiere el código para distinguirlas. El operador de plataforma
usa un ámbito separado y es el único que puede vincular una cuenta, indicando origen, destino
y rol. Se exige destino con personal y credencial de administrador para otorgar ese rol,
porque las contraseñas de vendedor admiten una longitud menor.

- Desarrollo API c8b93a5. La migración 029 reserva los nombres normalizados. Cada vínculo
  conserva la referencia explícita a la cuenta, el autor, fecha y permisos propios. El acceso
  sin código prioriza el origen activo, después el primer código activo en orden ascendente.
  Cambiar de negocio revoca la sesión anterior y conserva el vencimiento en una transacción.
  Pasaron 42 pruebas unitarias y 18 integraciones con PostgreSQL 19, incluidos duplicados
  previos, cambios sin permiso, desactivación y rechazo de elevación de rol.
- Desarrollo web c9ddcce. Cinco pruebas y compilación Docker aprobadas. El selector aparece
  con dos o más negocios activos. Pide confirmación para descartar cambios y avisa a otras
  pestañas del navegador. La revisión independiente detectó que la cabecera anterior se
  conservaba al ingresar y que otras pestañas quedaban desactualizadas. Se incorporaron
  navegación completa y sincronización entre pestañas.
- Evaluación y UX. Chrome a 360 y 1280 px con la API real local en Docker. Sin recargar,
  se comprobó ingreso sin código, cancelación, cambio de administrador a vendedor y retorno
  en dos pestañas, salida del personal y del operador a la portada, sin desbordes.
  Leídos AGENTS.md, flow.md, pos-desarrollo y pos-revision según cada rol.
  Pendiente revisión humana, integración y verificación posterior al despliegue.

### 2026-12-14 · Inicio desde la marca
HU-03, PR #86. La marca enlaza a / incluso con sesión activa. La portada ofrece volver
al área autorizada. Las demás pestañas resuelven el negocio nuevo por /acceso.
Compilación Docker y cinco pruebas web correctas. Evaluación UX en Chrome a 360 y 1280 px
desde acceso, negocio y plataforma, con retorno, dos pestañas y salida correctos.
Pendiente integración humana.

### 2026-12-14 · Mercado en el acceso
HU-03, PR #86, desarrollo y UX. Personal y operador comparten paleta con la portada.
La foto aparece al lado del formulario en escritorio y arriba en móvil. Docker y cinco
pruebas web aprobadas. Chrome a 360 y 1280 px, ambos accesos y modos, sin desbordes,
foto disponible y foco visible. Pendiente revisión humana.

### 2026-12-14 · Factura amarilla en el acceso
HU-03, PR #86. Imagen ilustrativa generada en WebP. La portada conserva su fotografía.
Docker y cinco pruebas web aprobadas. UX en Chrome confirmó la factura en escritorio
y el encabezado de marca en móvil a 1280 y 360 px sin desbordes. Pendiente revisión humana.

### 2026-12-14 · WhatsApp en otra pestaña
HU-03, PR #86. Docker y cinco pruebas web aprobadas. Chrome abrió una pestaña nueva
y conservó la portada. Se bloqueó la conexión externa durante la prueba. Pendiente revisión humana.

## 2026-12-15 · Identificación de clientes en HU-03 y HU-04

Rama codex/identificacion-clientes sobre codex/recibo-termico (#90). Lectura de AGENTS.md, flow.md y pos-desarrollo.

A petición del usuario se reemplaza la restricción numérica en altas, edición y búsqueda desde Caja. Se permiten letras y dígitos Unicode, solos o combinados, hasta 128 caracteres. Se conserva la búsqueda exacta, incluidos ceros iniciales y mayúsculas, y el almacenamiento textual sin migraciones.

En PostgreSQL temporal se verificaron el alta y búsqueda de 001Ab, edición a Ñandú y rechazo de 001-A. Pasaron 42 pruebas API, 19 de integración y 7 web. Demo recompilada en el puerto 3410. Sigue revisión humana después de #90.
