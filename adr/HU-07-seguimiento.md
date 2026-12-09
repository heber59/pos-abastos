# HU-07 · Consultar historial de ventas e inventario

## 2026-11-28 · Consulta interna de entradas de compra

- Rol: desarrollo de API.
- Rama: `feat/hu-07-historial-entradas`.
- Historias relacionadas: [HU-07](../HU/README.md#hu-07--consultar-historial-de-ventas-e-inventario)
  y [HU-02](HU-02-seguimiento.md).
- Siguiente responsable: evaluación independiente.

El [repositorio de inventario](../apps/api/src/modules/inventory/postgres-inventory-repository.ts)
consulta las entradas de un negocio con filtros opcionales por fecha,
producto, operador y tipo. El rango de fechas incluye ambos extremos.
Solo está disponible el tipo `purchase-entry`. Un filtro válido sin
coincidencias devuelve una lista vacía.

El resultado incluye la fecha, el actor, el tipo, el producto, la unidad, la
cantidad exacta y la referencia a compra y posición de línea. La consulta
ordena por fecha descendente, identificador de compra y número de línea.
Devuelve hasta 100 movimientos por defecto y acepta entre 1 y 200.

La consulta es interna y el actor filtrado identifica quién registró el
movimiento. Quedan pendientes la autorización de quien consulta, la interfaz,
la paginación y el historial de otros movimientos a medida que se contabilicen.
El incremento reutiliza la tabla existente y mantiene el historial inmutable.

## Verificación

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo. `bun run test`
compiló y aprobó 23 pruebas unitarias. `bun run test:postgres` aprobó
cinco integraciones con un PostgreSQL 19.0 aislado que se detuvo al terminar.
La [integración de inventario](../apps/api/test/inventory-postgres.integration.cjs)
verificó trazabilidad exacta, separación incluso con claves reutilizadas,
filtros inclusivos, orden, límite y resultados vacíos.

### Evaluación independiente

El 2026-11-28 se evaluó `7713e32` según AGENTS.md, flow.md y la skill de
revisión. La instalación congelada conservó el hash de `bun.lock` en una
copia limpia. Pasaron la compilación, 23 pruebas unitarias y cinco
integraciones en un clúster PostgreSQL 19.0 local dedicado, que se detuvo
al finalizar.

Se comprobaron los filtros combinados e inclusivos, el aislamiento entre
negocios con identificadores repetidos, el orden, el límite y la precisión
con referencia a compra y línea. El diff de implementación frente a
`c451143` sumó 178 líneas y pasó `git diff --check`. Se aprueba la consulta
interna para revisión humana. La autorización y la interfaz quedan pendientes.

## 2026-11-28 · Seguimiento y traspaso de HU-07

- Rol: responsable de HU.
- Evidencia: evaluación independiente en `4f2f8a5`.
- Estado: [en desarrollo](../HU/README.md#hu-07--consultar-historial-de-ventas-e-inventario).

Coordinación recibe la consulta interna de entradas de compra para
presentarla a revisión humana. El incremento comprobó filtros, trazabilidad
y separación por negocio. Para exponer el historial, desarrollo debe
verificar la autorización de quien consulta y completar la interfaz.
Las ventas, correcciones, devoluciones, anulaciones, mermas y diferencias
de conteo se incorporarán al conectar sus respectivas fuentes. La historia
sigue abierta hasta verificar los criterios y registrar su integración.

## 2026-12-09 · Logs de ventas con estado del comprobante

Rama `codex/logs-ventas-y-acciones-clientes`. El botón Ver ventas abre Logs
en otra pestaña. Logs también está disponible en el menú de administración.
El listado enlaza al detalle y permite abrir la foto si sigue vigente. La
ruta anterior redirige a Logs y conserva el cursor de paginación.

La revisión independiente aplicó AGENTS.md, flow.md y pos-revision. Pasaron
41 pruebas unitarias, 17 integraciones PostgreSQL y la compilación web.
La integración comprobó ventas con foto vigente, sin foto y con foto vencida
antes y después de la purga. En navegador se verificó la apertura de Logs
desde Ver ventas, el detalle, el regreso al listado y la apertura de la foto.
Sigue revisión humana.
