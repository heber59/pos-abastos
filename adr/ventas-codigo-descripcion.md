# HU-01, HU-03 y HU-04 · Búsqueda en Ventas y descripción de factura

2026-12-24 · Desarrollo y evaluación · feat/ventas-codigo-descripcion sobre main · En revisión.

- Productos permite crear, cambiar y borrar un código opcional de hasta 64 caracteres. Se admiten coincidencias múltiples y se conservan ceros iniciales.
- Ventas carga todas las páginas del catálogo activo, filtra por nombre o código sin perder la selección y sustituye la paginación visual por desplazamiento vertical desde nueve productos. En pantallas pequeñas puede desplazarse antes.
- Perfil admite hasta 500 caracteres por cuenta. La migración 047 agrega campos opcionales. Al confirmar se copia la descripción del vendedor en la venta para conservar el historial. La pantalla, el correo y el PDF comparten las filas entre Cliente y Productos. Las ventas previas quedan sin texto.

## Evidencia y traspaso

Leídos AGENTS.md, flow.md, pos-desarrollo y pos-contexto-grafo. Búsqueda textual por falta de Graphify. Evaluación independiente con pos-revision y cuatro pruebas enfocadas aprobadas. Se retiró el cambio de la demo local porque su controlador descartaba el código.

API y web con bun run test, 46 y 25 pruebas aprobadas. Compilación web aprobada. PostgreSQL 19 temporal, 21 pruebas aprobadas con node --test "test/*-postgres.integration.cjs" en apps/api. Al aplicar el esquema completo se corrigió la prueba de TRUNCATE para incluir tablas dependientes y seguir verificando la inmutabilidad. Se verificó la conservación de la descripción al borrarla del perfil.

Pendiente de UX/UI y revisión humana. Con sesión iniciada, probar nueve productos en móvil y escritorio, seleccionar uno, buscar otro con 001-A y volver a la lista. Guardar dos líneas en Perfil, confirmar una venta y comparar pantalla, impresión y PDF. Cambiar el perfil y reimprimir. Sin despliegue ni cierre de historias.
