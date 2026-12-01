# 0024 · Primer circuito web de caja

- Fecha: 2026-12-01.
- Rol: desarrollo web y UX/UI.
- Rama: `feat/primer-cliente-caja-web`.
- HU relacionadas: HU-01, HU-02, HU-03 y HU-04.
- Estado: en revisión.

Desde la sesión operativa, el administrador puede crear un producto por
kilogramo, cargar su imagen, habilitar efectivo y registrar una compra
pagada al contado con fecha explícita. La foto se reduce en el navegador
cuando supera 64 KiB y se sirve por una ruta del mismo origen que verifica
la sesión en la API. Los archivos permitidos son JPEG, PNG y WebP.

La caja permite elegir un producto con su tarjeta, buscar o crear el
cliente por cédula y confirmar efectivo con una unidad de venta fija.
El servidor persiste la venta y deja un enlace propio para consultar
fecha, referencia y total. El borrador usa la misma clave y los mismos
datos al reintentar un envío ambiguo. Si hay conflicto de clave de compra,
se consulta el registro y se confirma solo si coinciden los datos.

El servidor web usa `POS_OPERATIONAL_API_URL` y la sesión HTTP-only de
[acceso web](0020-acceso-web-operativo.md) para llamar la API privada.
Las mutaciones administrativas validan el rol vigente antes de invocar
la API. Se conserva el recorrido de demostración en sus rutas.

La entrega inicial cubre una línea por compra o venta, formato fijo y
pago completo en efectivo. Quedan pendientes los cobros mixtos, el
funcionamiento sin conexión, la paginación de productos y el resto de HU-04.

Desarrollo leyó AGENTS.md, flow.md, las referencias del proyecto y la guía
local de Server Actions de Next.js. Sigue evaluación independiente.
