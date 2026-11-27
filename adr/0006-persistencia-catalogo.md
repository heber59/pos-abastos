# 0006 · Persistencia PostgreSQL del catálogo

- **Fecha:** 2026-11-27.
- **Rol:** desarrollo de API.
- **HU relacionada:** [HU-01](../HU/README.md#hu-01--configurar-productos-y-unidades).
- **Rama:** `feat/hu-01-persistencia-postgresql`.
- **Estado:** en revisión.

## Decisión

El [repositorio de productos](../apps/api/src/modules/catalog/postgres-product-repository.ts)
persiste una fila por negocio y producto. Nombre, unidad base y revisión se
guardan en columnas. Los formatos se guardan juntos en JSONB, con factores
decimales como texto canónico para conservar su precisión al leerlos. La
validación de formatos sigue en el dominio. La [migración SQL](../apps/api/src/database/migrations/001-catalog-products.sql)
crea la tabla y sus restricciones.

Las escrituras de la configuración completa usan una sola sentencia
parametrizada. Una edición indica la revisión que leyó. Solo una de dos
ediciones concurrentes con la misma revisión puede guardarse. Todas las
operaciones exigen el ámbito de negocio. La API deberá obtener ese ámbito
de una sesión autorizada antes de incorporar rutas de catálogo.

Se usa PostgreSQL 19.0, la versión estable vigente al registrar la decisión,
y node-postgres `pg` 8.23.1 con `@types/pg` 8.23.1. El proyecto de
node-postgres documenta compatibilidad con Node 26 a partir de 8.21.
[Soporte de PostgreSQL](https://www.postgresql.org/support/versioning/),
[binarios de EDB](https://www.enterprisedb.com/download-postgresql-binaries),
[versiones de pg](https://www.npmjs.com/package/pg/v/8.23.1),
[versiones de @types/pg](https://www.npmjs.com/package/@types/pg/v/8.23.1) y
[notas de compatibilidad de Node](https://github.com/brianc/node-postgres/blob/master/CHANGELOG.md).

## Verificación y traspaso

Se comprobó la instalación congelada y la compilación con Bun 1.4.5 y
Node.js 26.13.1. La prueba de integración corrió contra PostgreSQL 19.0 en
Windows con los binarios portables de EDB verificados por SHA-256. Verificó
creación, lectura, actualización, precisión decimal, separación de negocios
y dos ediciones concurrentes. Los comandos están en la
[guía de la API](../apps/api/README.md#persistencia-del-catálogo).

Desarrollo leyó AGENTS.md, flow.md y las skills de desarrollo y dependencias.
La entrega depende del dominio de catálogo. Evaluación independiente es el
siguiente responsable. La interfaz, la autorización y la integración con
movimientos quedan para entregas posteriores.

## Evaluación independiente

El 2026-11-27, evaluación aplicó AGENTS.md, flow.md y las skills de revisión
y dependencias. Partió de una copia limpia de `3114198`. En Windows con
Node.js 26.13.1 y Bun 1.4.5, la instalación congelada instaló 110 paquetes
y conservó el hash de `bun.lock`. `bun run test` pasó las siete pruebas
unitarias y `bun run test:postgres` pasó la prueba de integración con
PostgreSQL 19.0 local. La prueba verificó creación, lectura, precisión
decimal, separación por negocio y rechazo de una edición desactualizada
cuando compite con otra. El clúster de prueba se detuvo al terminar.

La tabla oficial de versiones de PostgreSQL y las etiquetas vigentes del
registro npm confirmaron las versiones elegidas. El diff de implementación
contra `05a4e06` pasó `git diff --check` y sumó 296 líneas.

La evaluación técnica queda aprobada para el alcance de persistencia.
Coordinación recibe el incremento para revisión humana. Las rutas y la
autorización se validarán cuando se expongan operaciones al usuario.
