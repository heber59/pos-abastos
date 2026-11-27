# 0008 · Servicio de aplicación del catálogo

- **Fecha:** 2026-11-27.
- **Rol:** desarrollo de API.
- **HU relacionadas:** HU-01 y permisos de HU-03.
- **Rama:** `feat/hu-01-servicio-catalogo`.
- **Estado:** en revisión.

## Contrato

El [servicio de catálogo](../apps/api/src/modules/catalog/catalog-service.ts)
permite crear un producto, consultar su configuración por identificador y
editarla con la revisión obtenida en la consulta. Las tres operaciones
requieren un administrador y toman el identificador de negocio del
principal interno. Al crear, el servidor asigna el identificador de producto.
El dominio sigue validando la configuración y el repositorio PostgreSQL
mantiene cada operación dentro del negocio.

Una consulta o edición de un producto ausente en el negocio devuelve
`null`. Una revisión obsoleta provoca un conflicto, aun si la edición
concurrente ocurrió después de la lectura. La consulta de existencias
para vendedores corresponde a otro caso de uso.

El futuro controlador debe construir el principal desde una sesión
verificada y su pertenencia al negocio. Rol y ámbito provienen de esa
sesión. La autenticación y las rutas HTTP se incorporarán en una entrega
posterior.

## Verificación y traspaso

Se ejecutaron `bun run test` (10 pruebas aprobadas) y
`bun run test:postgres` (1 prueba aprobada contra PostgreSQL 19.0) según la
[guía de la API](../apps/api/README.md#persistencia-del-catálogo).
Las pruebas unitarias comprueban denegación de acceso, validación de dominio
y conflicto de revisión. La integración usa el repositorio real para
crear, consultar y editar, y comprueba que otro negocio no tiene acceso
al mismo producto.

Desarrollo leyó AGENTS.md, flow.md y la skill de desarrollo. Evaluación
independiente recibe la rama y la evidencia. HU-01 permanece en desarrollo.
