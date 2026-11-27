# 0011 · Membresías del personal por negocio

- Fecha: 2026-11-27.
- Rol: desarrollo de API.
- HU relacionada: [HU-03](HU-03-seguimiento.md).
- Siguiente responsable: evaluación independiente.

La [migración 006](../apps/api/src/database/migrations/006-staff-memberships.sql)
reúne negocio, identificador opaco de personal, rol y estado activo. La clave
compuesta permite que una misma persona sea administradora en un negocio y
vendedora en otro. La ficha de comprador tiene su propia tabla y un ámbito
independiente de la identidad de personal.

El [resolutor](../apps/api/src/modules/staff/staff-principal.ts) recibe la
identidad de una sesión que el llamador ya verificó y consulta el rol activo
del negocio seleccionado. Sin sesión o sin membresía activa devuelve un
contexto vacío. Catálogo puede consumir el contexto resultante y conserva
su validación de administrador.

El incremento deja pendientes la verificación de sesiones, las rutas y la
provisión de personal. La prueba de integración prepara membresías ficticias
en su propio esquema descartable.

## Verificación

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo. La instalación
congelada conservó el archivo de bloqueo. `bun run test` compiló y aprobó
24 pruebas unitarias. `bun run test:postgres` aprobó seis integraciones en
un PostgreSQL 19.0 temporal y aislado que se apagó al terminar.

La [prueba de membresías](../apps/api/test/staff-memberships-postgres.integration.cjs)
comprobó roles distintos para una misma persona, rechazo en catálogo de un
vendedor, ausencia de permiso para un comprador, desactivación y restricciones
de clave y rol.

## Evaluación independiente

El 2026-11-27 se evaluó `9abe799` conforme a AGENTS.md, flow.md y la
skill de revisión. Desde una copia limpia, la instalación congelada
conservó el hash de `bun.lock`. Pasaron la compilación, las 24 pruebas
unitarias y las seis integraciones en un clúster PostgreSQL 19.0 nuevo
en el puerto local 55438. El clúster se detuvo al finalizar.

Se comprobó que el rol se resuelve por negocio y solo con una membresía
activa. Una ficha de comprador por sí sola carece de acceso. El catálogo
acepta el contexto de administrador obtenido y rechaza al vendedor. La
entrega conserva sus límites de sesión, rutas, credenciales y provisión.
El diff de implementación pasó `git diff --check` y sumó 200 líneas
contra `c451143`. Evaluación aprueba el incremento para revisión humana.
