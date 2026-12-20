# Base web de POS Abastos

Requisitos: Node.js 26.15.0 (LTS) y Bun 1.4.5. Bun instala las dependencias
bloqueadas y Node ejecuta Next.js.

Desde la raíz del repositorio:

```sh
cd apps/web
bun install --frozen-lockfile
bun run build
bun run start
```

Abre [el sitio local](http://127.0.0.1:3000). Para desarrollo con recarga,
ejecuta `bun run dev` en lugar de la compilación y el arranque de producción.

Para revisar la apariencia, abre la página en una sesión de navegador nueva,
comprueba el modo del dispositivo, activa el otro modo desde la barra y
recarga. Comprueba que se conserva. Repite en un ancho de celular y usa
Tab y Enter para comprobar el botón con teclado.

## Acceso operativo en local

Aplica las migraciones, crea el administrador inicial y arranca la API con
PostgreSQL según el [ADR de acceso](../../adr/0019-acceso-api-operativa.md)
y el [aprovisionamiento](../../adr/0018-credenciales-personal.md). En una
terminal PowerShell separada, desde `apps/web`:

```powershell
$env:POS_OPERATIONAL_API_URL = 'http://127.0.0.1:3001'
$env:POS_OPERATIONAL_DEV_ORIGIN = 'http://127.0.0.1:3000'
bun run build
bun run start
```

Abre [la web local](http://127.0.0.1:3000/acceso) con el identificador de
negocio, usuario y contraseña del administrador. El alta crea una cuenta
vendedora en el mismo negocio. Cierra la sesión y entra como vendedor para
comprobar su acceso.

`POS_OPERATIONAL_API_URL` es una URL privada y confiable del servidor.
Configura una API operativa por entorno y mantén `POS_DEMO_API_URL` sin
definir al operar. El modo operativo tiene precedencia en la portada.
`POS_OPERATIONAL_DEV_ORIGIN` habilita HTTP solo para la dirección loopback
exacta indicada. Fuera de esa comprobación se usa cookie Secure y el
ingreso web requiere HTTPS. Omite esa variable fuera del entorno local.

## Abrir el catálogo editable

Para probar el catálogo con datos ficticios, sigue el
[arranque de la demo](../../README.md#demo-local-del-catálogo) y abre
[`/catalogo`](http://127.0.0.1:3000/catalogo). En el entorno operativo, el
administrador crea productos en **Productos**, registra las compras en
**Inventario** y habilita efectivo en **Medios de pago**.

Consulta la [propuesta de inicio por rol](../../adr/0038-inicio-operativo.md).

## Impresión de recibos en caja

Tras confirmar la venta o abrir su recibo desde Historial, puedes imprimir de nuevo sin registrar otra venta. El envío por correo requiere SMTP configurado.

En Android, vincula la PT-210 por Bluetooth, instala [RawBT](https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter) y selecciona la impresora ESC/POS de 384 puntos. Haz una prueba en RawBT. Desde Chrome, pulsa **Imprimir por Bluetooth**. Esta acción entrega a RawBT el contenido visible del recibo, que puede incluir datos del cliente. Comprueba el papel antes de repetir.

Si la aplicación no abre o el recibo es demasiado largo, usa la impresión del sistema con un servicio compatible. Selecciona rollo de 58 mm, escala 100 %, sin márgenes ni encabezados. El ancho útil es de 48 mm.

## AlPos en tablet

Desde **Perfil → Probar impresora** genera un ejemplo sin tocar ventas ni inventario.
Comprueba que se lean Piña, Limón, $ 10.500 y los diez dígitos al final.
En PC configura primero la impresora en el sistema operativo. En iOS usa AirPrint
o abre el PDF en una aplicación compatible. Si la aplicación instalada no abre
el diálogo del sistema, prueba desde el navegador del mismo dispositivo.

Desde el sitio HTTPS, abre **Perfil** desde tu nombre o inicial y pulsa **Instalar app**. En Chrome para Android también puedes usar el menú y elegir **Añadir a pantalla de inicio**. En Safari para iPad encontrarás esa opción en **Compartir**. Abre el icono de AlPos. Necesitas internet para operar.

En el recibo de venta, pulsa **Compartir PDF** y elige una aplicación y un destinatario. Si el dispositivo no admite compartir archivos, usa **Descargar PDF** y adjúntalo. El PDF reproduce el recibo original como imagen y puede contener datos del cliente.

Como administrador, entra en **Productos → Eliminar producto**, selecciona un producto sin existencias ni pedidos pendientes y confirma. Para recuperarlo, elige **Eliminados** y confirma la restauración. El nombre queda reservado y el historial se conserva.
