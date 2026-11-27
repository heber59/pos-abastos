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
