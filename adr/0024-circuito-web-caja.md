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

## Verificación

En una copia temporal pasaron la instalación congelada de Bun y la
compilación de API y web. El arranque leyó la configuración operativa
en tiempo de ejecución. Se usó PostgreSQL 19.0 local con datos sintéticos.

En Chrome se aprovisionó un administrador por CLI y se dio de alta un
vendedor desde la interfaz. El administrador creó una naranja por kilogramo,
cargó una imagen PNG mayor a 64 KiB, habilitó efectivo y registró una compra
de 10 kg. La tarjeta mostró la imagen comprimida, con al menos 120 px de
alto, y la ruta devolvió 401 sin sesión.

El vendedor creó el cliente por cédula, vendió 2,5 kg a 3.000 COP por
kilogramo y consultó el recibo de 7.500 COP con fecha y referencia. Después
de reiniciar ambos servicios, abrió el mismo enlace, comprobó el stock
de 7,5 kg y volvió a encontrar el cliente por cédula.

En una segunda ejecución se descartó la primera respuesta HTTP de cada
confirmación. Los reintentos de compra y venta conservaron sus referencias
y el stock final de 7,5 kg. Se verificó ausencia de desplazamiento
horizontal a 360, 390, 768 y 1.024 px en claro y oscuro. Se detuvieron los
servicios y el clúster al terminar.

La presentación del stock convierte gramos a kilogramos desplazando el
decimal y conserva la precisión textual. Pasaron cuatro comprobaciones
de formato, incluida la conversión de 7.500 g a 7,5 kg y cantidades con
parte entera superior al máximo seguro de JavaScript.

## Evaluación independiente

Compilaron Next y Nest. Pasaron 38 pruebas unitarias y 14 integraciones
con PostgreSQL. UX/UI repitió desde una copia limpia la preparación con
foto, la compra de 10 kg y la venta de 2,5 kg en efectivo. Tras reiniciar
Next y Nest, abrió el mismo recibo de 7.500 COP con fecha y comprobó la
foto y el saldo de 7,5 kg. Los procesos de prueba se detuvieron.

Chrome en 360, 390, 768 y 1.024 px, en claro y oscuro, mostró un único
total, foto de al menos 120 px, botón principal de 44 px y ningún
desbordamiento horizontal. El vendedor no vio la preparación.
