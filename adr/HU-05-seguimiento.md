# HU-05 · Seguimiento de cartera

## 2026-11-29 · Abonos a ventas a crédito

- Rol: desarrollo de API.
- Rama: `feat/primer-cliente-abonos-venta`.
- Siguiente responsable: evaluación independiente.

La [migración 011](../apps/api/src/database/migrations/011-sale-repayments.sql)
registra cada abono por separado y conserva la venta original. La clave
del abono es única dentro de su negocio. Cada registro guarda importe
decimal exacto, medio y destino como datos históricos, y el instante
asignado por PostgreSQL.

El [repositorio](../apps/api/src/modules/sales/postgres-sale-repayment-repository.ts)
bloquea la venta a crédito antes de consultar el saldo disponible y escribir
el abono. El saldo se calcula restando los abonos confirmados al saldo original.
Repetir la clave y los mismos datos devuelve el registro original. Reutilizar
la clave con otra venta o datos distintos devuelve un conflicto. El vencimiento
original y las existencias se conservan.

El llamador interno debe autorizar al usuario y resolver el medio y destino
activos del negocio, incluidos los requisitos de referencia y soporte, antes
de invocar el repositorio. La conexión a rutas, el procesamiento de fondos
y los abonos a proveedores quedan para entregas posteriores.

La instalación congelada y la compilación finalizaron correctamente. Pasaron
27 pruebas unitarias y 8 integraciones en PostgreSQL 19.0 local. La prueba
nueva verificó crédito parcial y liquidación, exceso, concurrencia, reintentos,
aislamiento por negocio, conservación de venta y stock, y hora de servidor.
El clúster temporal se detuvo al terminar.

### Evaluación independiente de abonos

El 2026-11-29, la revisión detectó que un fallo al revertir podía ocultar
el error original y liberar la conexión sin marcarla para descarte.
`4a6b2b3` conserva el error original y descarta la conexión en ese caso.

En una copia limpia del commit corregido, la instalación congelada
conservó `bun.lock`, la compilación pasó y se aprobaron 28 pruebas
unitarias y ocho integraciones con PostgreSQL 19.0. Pasó la prueba de
reversión fallida. También se comprobaron el saldo exacto, los pagos
parciales y totales, el aislamiento, los reintentos y la concurrencia
sin cambios a la venta original ni al stock. El clúster local se detuvo.
Se aprueba el repositorio interno para revisión humana.

## 2026-11-29 · Seguimiento y traspaso de HU-05

- Rol: responsable de HU.
- Evidencia: evaluación independiente en `1fca61d`, con 28 pruebas unitarias
  y ocho integraciones PostgreSQL aprobadas.
- Estado: [en desarrollo](../HU/README.md#hu-05--manejar-compras-y-ventas-con-pago-pendiente).

Coordinación recibe para revisión humana el registro interno de abonos
parciales y totales de venta. Se comprobó la conservación del historial,
saldo exacto, aislamiento por negocio y reintentos concurrentes sin
duplicar abonos ni cambiar la venta original o sus existencias.

Para el flujo operativo, desarrollo debe validar la autorización del actor
y resolver los medios y cuentas activos dentro del negocio, además de
completar las rutas y la interfaz. Quedan pendientes los abonos de compras,
la consulta de estados de cartera y el acuerdo sobre la hora efectiva del
abono y su distinción del instante de registro. La historia sigue abierta.

## 2026-12-10 · Préstamos entregados y recibidos

Rama `codex/prestamos-del-negocio`. El administrador registra préstamos en
ambas direcciones con contraparte, monto exacto, fecha y vencimiento
opcional. La referencia puede identificar la compra financiada. El detalle
conserva los abonos y muestra el saldo. La referencia es informativa y el
registro se mantiene separado de compras, existencias y movimientos de caja.

Las integraciones comprobaron aislamiento y abonos exactos e idempotentes.
En navegador se registró un préstamo recibido de 200.000,50 COP asociado
por referencia a una compra sintética y un abono de 100.000,25 COP. Se
confirmó el saldo de 100.000,25 COP y el acceso administrativo.
Sigue revisión humana.

## 2026-12-11 · Alta simplificada y edición de montos de préstamos

Rama `codex/vendedores-prestamos-ci`. El alta de préstamos deja de solicitar
contraparte y la migración 028 permite omitirla. El API conserva el campo
opcional por compatibilidad y muestra las contrapartes ya registradas.
El monto de préstamo y el del abono se muestran en COP al salir del campo.
Al volver a editar, se quitan los separadores y se conserva la parte decimal
para que borrar o sustituir un dígito no malforme el monto enviado.

Pasaron 42 pruebas unitarias de API, cinco pruebas web y la integración
PostgreSQL de préstamos. La integración comprobó el alta y el reintento sin
contraparte, la lectura del dato histórico y el saldo exacto tras abonos.
La prueba web cubrió formatear, borrar un dígito, volver a formatear y
convertir el monto al valor enviado. Pendiente verificación en navegador.
Desarrollo leyó AGENTS.md, flow.md, pos-desarrollo y los criterios de HU-05.

## 2026-12-17 · HU-05 · Espacio para abonos y acciones de tarjetas

Desarrollo y revisión independiente en `codex/recibo-logo-temas`, PR #109.
Se leyeron AGENTS.md, flow.md, pos-desarrollo y pos-revision según el rol.

Se separaron el saldo, el enlace al recibo, el importe y la confirmación
del abono. Las acciones de tarjeta del portal conservan su destino y
semántica de enlace con borde, relleno y foco visible. Se conserva el
subrayado en la navegación de regreso. Sin cambios en pagos ni reintentos.

Compilación Next y 20 pruebas web correctas. Chrome con datos simulados
en Préstamos, Startup claro y oscuro a 320, 375, 768, 980 y 1360 px.
Se midieron controles visibles de al menos 44 px de alto sin desborde
horizontal. No se registraron cobros. Sigue la revisión humana del PR.
