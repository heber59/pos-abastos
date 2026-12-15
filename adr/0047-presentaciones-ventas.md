# 0047 · Presentaciones de venta y entradas de inventario

2026-12-15 · HU-01, HU-02 y HU-04 · Desarrollo y coordinación · `codex/presentaciones-ventas`
sobre `codex/acceso-negocios`. Leídos AGENTS.md, flow.md, pos-desarrollo y las fuentes de las HU.

Se retiran la selección de empaque y la bandera de compra. Las entradas usan kg o unidades
según el producto. El servidor valida la unidad y convierte kg a gramos. Las correcciones
conservan el factor original. Los movimientos anteriores siguen siendo legibles.

La venta solicita presentación, cantidad y precio total en COP. No hay precio preconfigurado.
La cantidad y el factor determinan el descuento de inventario, sin multiplicar el precio ingresado.
Se retiraron los controles, cálculos, estilos y validaciones exclusivos del precio unitario.
Los comprobantes históricos conservan su precio unitario cuando lo tienen.

En la entrega integrada pasaron las 42 pruebas de la API, cinco de la web y 19 de PostgreSQL 19.
Se probaron entradas sin empaque, rechazo de campos anteriores, unidades incompatibles,
total de venta, reintentos y correcciones. Desplegar API y web juntas y recargar formularios
abiertos antes de operar. Pendiente revisión humana.
