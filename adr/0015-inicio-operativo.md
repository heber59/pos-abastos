# 0015 · Inicio operativo del primer cliente

- **Estado:** propuesta para revisión humana.
- **Roles:** coordinación, responsable de HU y UX/UI.
- **Alcance:** [primer cliente](../HU/primer-cliente.md) y
  [acuerdo UX/UI](0003-fundamentos-ux-ui.md).

## Opciones y acceso

El inicio operativo presenta tarjetas para los módulos implementados que la
persona puede usar según su sesión y su negocio. Ventas aparece primero
cuando está disponible. El orden y los permisos se conservan en móvil. Los
módulos pendientes se identifican en el backlog.

Cada opción abre una pantalla operativa. Dentro de ella se muestran acciones
como **Nuevo producto**, **Registrar compra** o **Registrar abono** cuando el
rol permite realizarlas. El catálogo de módulos se incorpora con la aplicación.
El administrador configura los datos del negocio dentro de las pantallas
correspondientes, como medios de pago, destinos y motivos de merma.

La API obtiene el negocio y el rol de la sesión autorizada y comprueba cada
operación. Al abrir una lista sin registros, la web explica qué se puede
hacer y ofrece la acción de creación si la persona tiene permiso. Los fallos
de conexión y los errores de validación se muestran en su propio estado.

## Incrementos propuestos

1. Conectar sesión, permisos e inicio por rol. Entregar el primer recorrido
   con catálogo persistente, listado y alta y edición de productos y formatos.
2. Conectar ficha de clientes, compras, stock y configuración de pagos.
3. Conectar ventas y abonos. Añadir las pantallas correspondientes de cartera,
   mermas y tablero conforme a los criterios y dependencias del primer cliente.

Para aceptar cada opción, verificar que un rol autorizado pueda completar el
recorrido desde el inicio, que el guardado pueda recuperarse y que un rol sin
permiso reciba un rechazo de la API. La demo local sirve para mostrar el
catálogo mientras se completa el recorrido con sesión y PostgreSQL.
