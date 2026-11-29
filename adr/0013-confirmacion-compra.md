# 0013 · Confirmación interna de compras

- Fecha: 2026-11-28.
- Rol: desarrollo de API.
- Rama: `feat/primer-cliente-confirma-compra`.
- Historias relacionadas: [HU-02](HU-02-seguimiento.md) y [HU-03](HU-03-seguimiento.md).
- Siguiente responsable: evaluación independiente.

El [servicio de confirmación](../apps/api/src/modules/purchases/purchase-confirmation-service.ts)
recibe un contexto de personal ya resuelto y requiere rol administrador.
Obtiene el negocio y el operador de ese contexto. Resuelve los identificadores
de producto dentro del catálogo de ese negocio y aplica los formatos de compra
existentes. El llamador aporta cantidades, formatos e importes.

La consulta de catálogo bloquea las filas con `FOR SHARE` hasta terminar
la transacción que registra la compra y sus entradas. La captura usa
el factor o peso efectivo del snapshot resultante. Una edición concurrente
queda ordenada respecto a la confirmación. Una clave de compra duplicada
queda rechazada y cualquier fallo de la escritura revierte ambas partes.

El incremento conserva el campo de fecha de calendario del dominio. Siguen
pendientes la decisión de fecha y hora operativa, la conexión a sesiones y
rutas, y la política de reintentos. No incorpora credenciales.

## Verificación

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo. La instalación
congelada, la compilación y las 24 pruebas unitarias pasaron. Se aprobaron
siete integraciones con PostgreSQL 19.0 en un clúster temporal que se detuvo
al terminar.

La [prueba de confirmación](../apps/api/test/purchase-confirmation-postgres.integration.cjs)
comprobó que 10 kg se registran como 10.000 g, la denegación al vendedor y a
una sesión ausente, el aislamiento entre negocios, el rechazo de formatos
desconocidos y duplicados, la reversión ante un fallo de inserción en
inventario y la espera a una edición concurrente del catálogo.

## Evaluación independiente

El 2026-11-28, evaluación aplicó AGENTS.md, flow.md y la skill de revisión.
Desde una copia limpia de `637d2ae`, la instalación congelada conservó
`bun.lock`. Pasaron la compilación, 24 pruebas unitarias y siete integraciones
en un clúster PostgreSQL 19.0 local dedicado, que se detuvo al finalizar.

Se confirmó que un administrador registra 10 kg como 10.000 g y que
se deniega al vendedor, a quien carece de sesión y a los productos de otro
negocio. Un duplicado o un fallo al escribir las entradas deja el saldo
intacto. La confirmación espera la edición concurrente del catálogo y
conserva el factor aplicado. Se aprueba el alcance interno para revisión
humana. Fecha y hora operativa, sesiones y exposición HTTP siguen pendientes.
