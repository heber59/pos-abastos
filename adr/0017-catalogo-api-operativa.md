# 0017 · API operativa protegida de catálogo

- Fecha: 2026-11-29.
- Rol: desarrollo de API.
- Rama: `feat/catalogo-api-operativa`.
- Historia: [HU-01](HU-01-seguimiento.md).
- Siguiente responsable: evaluación independiente.

Con `PGHOST` presente, el arranque normal incorpora el
[módulo operativo](../apps/api/src/operational-app.module.ts), que usa los
parámetros PostgreSQL estándar del entorno. La ruta de salud permanece
disponible al arrancar sin base. El módulo de demostración conserva su
arranque independiente.

El [controlador](../apps/api/src/modules/catalog/catalog.controller.ts)
ofrece `POST /catalogo/productos`, `GET /catalogo/productos/:id` y
`PUT /catalogo/productos/:id`. La creación y la edición reciben el
nombre, unidad base y formatos. La edición recibe también la revisión
anterior. El servicio exige una sesión de administrador en el negocio
del producto. La sesión se resuelve con `Authorization: Bearer` y el
ámbito procede de esa sesión. Los encabezados o cuerpos con roles o
negocios ajenos quedan fuera del contrato.

El contrato distingue sesión inválida, falta de permiso, producto
inexistente dentro del negocio, datos inválidos y revisión en conflicto.
El listado, la interfaz web operativa y el mecanismo público de acceso
siguen pendientes. Las sesiones de las pruebas se crean por la interfaz
interna en un esquema descartable.
