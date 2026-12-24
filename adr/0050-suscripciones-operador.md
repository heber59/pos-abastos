# Suscripciones comerciales del operador

- Fecha: 2026-12-24.
- Estado: en revisión humana.

El operador de plataforma dispone de una sección Clientes y suscripciones.
Se registra una tarifa mensual en COP enteros (cero admite cortesía) y una fecha
de vencimiento por negocio, incluidos los negocios históricos aprovisionados
por consola. Un negocio sin datos aparece sin configurar: no se presupone una
tarifa ni una fecha. La vigencia incluye el día de vencimiento en Bogotá y
avisa los siguientes siete días. El resumen cubre todos los negocios, no solo
la página. El valor mensual vigente es una estimación contractual, no recaudo.

La migración 048 crea una tabla separada. Los endpoints requieren sesión de
operador; las cuentas de personal no pueden consultarlos ni editarlos.
Se valida existencia, importe, fecha y revisión para evitar sobrescrituras
concurrentes. Se conserva autor y fecha de la última modificación; no se
automatiza el cobro, la suspensión, las notificaciones ni el cambio de acceso.
No se asignan datos comerciales reales en la migración.

## Verificación

47 pruebas unitarias API, 25 web, compilación API y web aprobadas.
Integración HTTP PostgreSQL 19 aprobada con dos negocios ficticios, permisos
de operador, validación, paginación, vencimientos y concurrencia.
Prueba de rol pos_runtime: lectura, inserción y actualización autorizadas,
sin DELETE ni cambio de identificador. Prueba navegador local: login de
operador, navegación, guardado de COP 89.000, persistencia tras recarga,
360px y 1280px sin desbordamiento ni errores JS.

La rama depende de ventas #124 (047). La suscripción usa 048 para evitar
colisión; revisar y fusionar esta rama en la rama de ventas antes de
integrar el PR de ventas en main. No se ha desplegado a producción.

Al integrar ambos cambios, se agregan los permisos de columna de actualización
para código de producto y descripción de recibo del PR 124. No se concede
UPDATE general ni se permite modificar la descripción histórica de ventas.

## Vista integrada con ventas

La revisión solicitada por el usuario sustituye tarjetas por una hoja comercial
con resumen compacto, tabla de mensualidad/vencimiento/estado, búsqueda, filtros
y lista adaptada a móvil. El resumen global no se altera al filtrar.
47 pruebas API, 25 web, compilaciones y 3 integraciones PostgreSQL (plataforma,
catálogo y ventas) aprobadas sobre las migraciones 047 y 048 combinadas.
Vista local en 3310 con una copia aislada de la base previa: se preserva la
original. Verificadas 10 empresas ficticias, búsqueda y estado, ancho 360/1280,
y Ventas con 12 productos, desplazamiento, búsqueda por código y cliente 12.
No se confirmó una venta durante la prueba ni se accedió a datos reales.
